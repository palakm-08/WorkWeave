const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    message_content : {
        type : String,
        minlength : 1,
        maxlength : 200,
        default : null,
        required : function(){
            return this.message_type === 'text' || this.message_type === 'mixed';
        }
    },

    image_url : {
        type : String,
        default : null,
        required : function(){
            return this.message_type === 'image' || this.message_type === 'mixed';
        }
    },

    message_type : {
        type : String,
        enum : ['text', 'image', 'mixed'],
        required : true
    },

    sender :{
        type : mongoose.Schema.Types.ObjectId,
        ref : 'User',
        required : true
    },

    group : {
        type : mongoose.Schema.Types.ObjectId,
        ref: 'Group',
        required : true
    }

}, {timestamps : true});

messageSchema.index({group : 1, createdAt : -1});

const Message = mongoose.model('Message', messageSchema);
module.exports = Message;