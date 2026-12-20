const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
    group_name :{
        type : String, 
        required : true,
        minlength : 3,
        maxlength : 30,
        trim : true
    },

    created_by : {
        type : mongoose.Schema.Types.ObjectId,
        ref : 'User',
        required : true
    },

    description : {
        type : String,
        required : true,
        minlength : 3,
        maxlength : 100,
        default : ''
    }

}, {timestamps : true});

groupSchema.index({created_by : 1, createdAt : 1});
groupSchema.index({group_name : 1, created_by : 1}, {unique : true});

const Group = mongoose.model('Group', groupSchema);
module.exports = Group;